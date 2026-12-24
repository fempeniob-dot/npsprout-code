export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { interviewActor, recordSkip } from '@/lib/practice-interview/server';

// POST { key } marks an optional question as skipped (skipped never means "no").

export async function POST(req: NextRequest) {
  try {
    const actor = await interviewActor();
    if (actor instanceof NextResponse) return actor;
    const body = await req.json().catch(() => ({}));
    const result = await recordSkip(actor, String(body?.key ?? ''));
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.httpStatus });
    return NextResponse.json(result);
  } catch (error) {
    console.error('Practice interview skip error:', error);
    return NextResponse.json({ error: 'Failed to skip' }, { status: 500 });
  }
}
